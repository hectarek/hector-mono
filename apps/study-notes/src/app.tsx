import { Button } from "@repo/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@repo/ui/components/card";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemTitle,
} from "@repo/ui/components/item";
import { courses, materialLabels, materialPath } from "./resources";

export function App() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-10">
      <header className="flex flex-col gap-2">
        <h1 className="font-heading text-3xl font-semibold">Study notes</h1>
        <p className="text-muted-foreground">
          Guides and practice quizzes written while taking online courses. They
          are unofficial, and not made or checked by the course or the exam
          provider.
        </p>
      </header>
      {courses.map((course) => (
        <Card key={course.slug}>
          <CardHeader>
            <CardTitle>
              <h2>{course.title}</h2>
            </CardTitle>
            <CardDescription>{course.about}</CardDescription>
          </CardHeader>
          <CardContent>
            <ItemGroup>
              {course.sections.map((section) => (
                <Item key={section.title} variant="outline" role="listitem">
                  <ItemContent>
                    <ItemTitle>
                      {section.number ? `${section.number}. ` : ""}
                      {section.title}
                    </ItemTitle>
                  </ItemContent>
                  <ItemActions>
                    {section.materials.length === 0 ? (
                      <span className="text-sm text-muted-foreground">
                        {section.folder ? "Not ready yet" : "No guide or quiz"}
                      </span>
                    ) : (
                      section.materials.map((material) => (
                        <Button
                          key={material}
                          variant="outline"
                          nativeButton={false}
                          render={
                            <a href={materialPath(course, section, material)}>
                              {materialLabels[material]}
                            </a>
                          }
                        />
                      ))
                    )}
                  </ItemActions>
                </Item>
              ))}
            </ItemGroup>
          </CardContent>
        </Card>
      ))}
    </main>
  );
}
